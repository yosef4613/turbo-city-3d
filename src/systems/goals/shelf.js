// מדף הגביעים בבית: רואים את הגביעים שהרווחת, ניגשים, ו-F מספר על כל אחד איך הרווחת אותו (חצים — הגביע הבא, E — חזרה).
// בבית שיש בו ארונות גביעים הם עומדים בהם (הבית בונה אותם: house8/interior8.js · planCups), ובבית קטן — מדף על הקיר, במקום שהבית מצא (home.cupPlaces).
import * as THREE from 'three';
import { createInside, INSIDE, S } from '../home/inside.js';
import { K } from '../home/geom.js';
import { cup, cupFine, empty } from './cups.js';

const STEP = 0.128, TIER_H = 0.3, LOW = 0.86, HIGH = 1.2, DEPTH = 0.17, REACH = 1.45, WOOD = 0x6b4326, DARK = 0x432716;
export function createShelf({ ctx, call, cups, dayText }) {
  let Y0 = LOW, on = false, fresh = 0, mesh = null, big = null, spot = null, slots = [], open = null, near = false, told = '', acts = [], t = 0, ease = 0;
  const cam = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: 40 }, v = new THREE.Vector3();

  function board(B, w, cols, rows) {
    const H = rows * TIER_H + 0.05, tk = 0.022;
    B.box(w, H, 0.014, 0, Y0 + H / 2, 0.007, 0x233248, S.fabric);
    for (const s of [-1, 1]) B.box(tk, H, DEPTH, s * (w / 2 - tk / 2), Y0 + H / 2, DEPTH / 2, WOOD, K.wood);
    for (let r = 0; r <= rows; r++) { B.box(w - (r && r < rows ? tk * 2 : -0.03), r === rows ? 0.034 : tk, r === rows ? DEPTH + 0.025 : DEPTH - 0.008, 0, Y0 + r * TIER_H + (r === rows ? 0.03 : 0), DEPTH / 2, r === rows ? DARK : WOOD, K.wood); if (r) B.box(w - 0.09, 0.008, 0.012, 0, Y0 + r * TIER_H - 0.017, DEPTH - 0.03, 0xffecc8, K.lamp); }
    // כתר קטן באמצע: כוכב הזהב של צוות טורבו
    B.at(0, Y0 + H + 0.065, 0.05); B.cyl(0.05, 0.016, 0, 0, 0, DARK, K.wood, 20); B.pop();
    B.tilt(0, Y0 + H + 0.055, 0.045, Math.PI / 2, 'x'); B.cyl(0.056, 0.018, 0, 0, 0, 0xf0be3c, K.metal, 22); B.cyl(0.044, 0.022, 0, 0, 0, 0x233248, S.carpaint, 22); B.prism(Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5, k = i % 2 ? 0.014 : 0.034; return [Math.sin(a) * k, -Math.cos(a) * k]; }), 0.008, 0.015, 0xf0be3c, K.metal); B.pop();
  }
  function show() {
    hide(); const P = call('home', 'cupPlaces'), w = call('home', 'walker'); if (!P || !w || !w.floorY) return false; on = true;
    if (P.cabinets.length) { const by = new Map(cups().map((g) => [g.id, g])); slots = P.cabinets.filter((q) => by.has(q.id)).map((q) => ({ g: by.get(q.id), X: q.x, Y: q.y, Z: q.z, nx: q.nx, nz: q.nz, front: q.front, f: q.f, c: q.c, k: q.k })); return true; }
    if (!P.shelf) return false;
    spot = { ...P.shelf, y: w.floorY[P.shelf.f] || 0 }; Y0 = spot.high ? HIGH : LOW; const all = cups(), cols = Math.max(3, Math.floor((spot.w - 0.05) / STEP)), rows = Math.min(spot.high ? 3 : 4, Math.max(3, Math.ceil(all.length / cols))), room = cols * rows;
    // לכל גביע מקום קבוע. קיר צר: קודם מה שהרווחת, ואז הזהב
    const L2 = all.length <= room ? all : all.slice().sort((a, b) => b.on - a.on || b.tier - a.tier).slice(0, room), wide = (cols - 1) * STEP; slots = [];
    const B = createInside(24000); board(B, spot.w, cols, rows);
    L2.forEach((g, i) => { const c = i % cols, r = rows - 1 - Math.floor(i / cols), x = -wide / 2 + (cols - 1 - c) * STEP, y = Y0 + r * TIER_H + 0.012; slots.push({ g, x, y, r, X: spot.x + spot.nz * x, Y: spot.y + y, Z: spot.z - spot.nx * x, nx: spot.nx, nz: spot.nz, front: DEPTH, f: spot.f, c: 0, k: 1 }); B.at(x, y, DEPTH * 0.52); if (g.on) cup(B, g.tier, g.top); else empty(B); B.pop(); });
    mesh = new THREE.Mesh(B.build(), INSIDE().mat); mesh.name = 'goal-shelf'; mesh.userData.shadow = false; mesh.position.set(spot.x, spot.y, spot.z); mesh.rotation.y = Math.atan2(spot.nx, spot.nz); mesh.updateMatrixWorld(true);
    call('render', 'add', mesh); acts = ((call('home', 'interior') || {}).actions || []).filter((a) => a.f === spot.f); return true;
  }
  function hide() { on = false; close(); if (near) { near = false; prompt(null); } if (mesh) { call('render', 'remove', mesh); mesh.geometry.dispose(); mesh = null; } spot = null; slots = []; }
  const prompt = (o) => { call('ui', 'prompt', o); told = o ? o.text : ''; };
  const from = (s, u, y, d) => v.set(s.X + s.nz * u + s.nx * d, s.Y + y, s.Z - s.nx * u + s.nz * d); // u — לאורך המדף, d — החוצה
  // החצים עוברים גם לארון הסמוך באותו חדר
  const around = () => slots.filter((s) => s.g.on && s.f === open.f && Math.hypot(s.X - open.X, s.Z - open.Z) < 5);
  // יוסף זז הצידה מהארון, כדי שהמצלמה תעמוד בינו לבין הגביעים
  function aside(s) { const w = call('home', 'walker'); if (!w) return; for (const [d, u] of [[1.75, 0.5], [1.75, -0.5], [1.75, 0], [1.4, 1.0], [1.4, -1.0], [1.1, 1.2], [1.1, -1.2], [2.2, 0]]) { const q = from(s, u, 0, s.front + d); if (!w.free(q.x, q.z, s.f)) continue; call('home', 'walkTo', q.x, q.z, Math.atan2(-s.nx, s.nz), s.f); return; } }
  // הארון מאחורי הגביע מוחשך, כדי שיראו רק אותו
  let veil = null;
  function shade(s) { unshade(); const g = new THREE.PlaneGeometry(6, 4), n = g.attributes.position.count, c = new Float32Array(n * 4); for (let i = 0; i < n; i++) { c[i * 4] = 0.03; c[i * 4 + 1] = 0.05; c[i * 4 + 2] = 0.08; c[i * 4 + 3] = 0.62; } g.setAttribute('color', new THREE.BufferAttribute(c, 4)); veil = new THREE.Mesh(g, INSIDE().glass); veil.name = 'goal-veil'; veil.renderOrder = 5; veil.userData.shadow = false; veil.position.copy(from(s, 0, 0.1, s.front + 0.015)); veil.rotation.y = Math.atan2(s.nx, s.nz); call('render', 'add', veil); }
  function unshade() { if (veil) { call('render', 'remove', veil); veil.geometry.dispose(); veil = null; } }
  const won = (c = open ? open.c : null) => slots.filter((s) => s.g.on && (c == null || s.c === c));
  // הסדר של החצים: שורה אחרי שורה, מימין לשמאל
  function pick(s) {
    open = s; ease = 0; if (big) { call('render', 'remove', big); big.geometry.dispose(); big = null; }
    const B = createInside(60000); cupFine(B, s.g.tier, s.g.top); big = new THREE.Mesh(B.build(), INSIDE().mat); big.name = 'goal-shelf'; big.userData.shadow = false; const p = from(s, 0, 0.02, s.front + 0.1 * s.k); big.position.copy(p); big.scale.setScalar(s.k); big.rotation.y = Math.atan2(s.nx, s.nz); call('render', 'add', big); shade(s);
    const L = around(), i = L.indexOf(s); call('ui', 'goalSheet', { art: s.g.art, tier: s.g.tier, t: s.g.name, s: s.g.desc, day: dayText(s.g.day), n: i + 1, of: L.length });
  }
  function close() { if (!open) return; open = null; unshade(); if (big) { call('render', 'remove', big); big.geometry.dispose(); big = null; } call('ui', 'goalSheet', null); told = ''; }
  function start(u) {
    const L = won(0); if (!L.length) { call('ui', 'toast', 'המדף מחכה. הגביע הראשון — בטלפון, ב"הישגים"', { kind: 'info', icon: 'medal', ms: 4200 }); return; }
    // יוסף צעד אחורה, כדי שהמצלמה תעמוד בינו לבין המדף
    const w = call('home', 'walker'), e = Math.max(-0.5, Math.min(0.5, u)), q = { x: spot.x + spot.nz * e + spot.nx * 1.15, z: spot.z - spot.nx * e + spot.nz * 1.15 }; if (w && w.free(q.x, q.z, spot.f)) call('home', 'walkTo', q.x, q.z, Math.atan2(-spot.nx, spot.nz), spot.f);
    prompt(null); call('audio', 'play', 'place', { volume: 0.5 });
    pick(L.slice().sort((a, b) => Math.abs(a.x - u) + Math.abs(a.r - 2) * 0.12 - Math.abs(b.x - u) - Math.abs(b.r - 2) * 0.12)[0]);
  }
  return {
    show, hide, get on() { return on; }, places: () => slots.map((s) => ({ id: s.g.id, on: s.g.on, x: s.X, y: s.Y, z: s.Z, nx: s.nx, nz: s.nz, f: s.f, c: s.c })),
    /** F ליד ארון גביעים (home/mine): הארון שליד (x, z). true — טופל */
    openAt(x, z, f) {
      if (!on || spot || open) return false; let c = -1, bd = 1.6; for (const s of slots) if (s.f === f) { const d = Math.hypot(s.X - x, s.Z - z); if (d < bd) { bd = d; c = s.c; } } if (c < 0) return false;
      const L = won(c); if (!L.length) { const n = (call('goals', 'nearest', 8) || []).find((q) => slots.some((s) => s.c === c && s.g.id === q.id)) || slots.find((s) => s.c === c).g; call('ui', 'toast', `הארון מחכה לגביע הראשון. למשל ״${n.name}״: ${n.todo || n.desc}`, { kind: 'info', icon: 'medal', ms: 5600 }); return true; }
      const w = call('home', 'walker'), e = w ? L.slice().sort((a, b) => Math.hypot(a.X - w.x, a.Z - w.z) - Math.hypot(b.X - w.x, b.Z - w.z) || b.Y - a.Y)[0] : L[0]; call('audio', 'play', 'place', { volume: 0.5 }); aside(e); fresh = 3; pick(e); return true;
    }, get open() { return open ? open.g.id : null; }, get slots() { return slots.map((s) => ({ id: s.g.id, on: s.g.on })); }, spot: () => (spot ? { ...spot } : null),
    step(input) {
      if (!on) return; if (fresh > 0) { fresh--; for (const a of ['up', 'down', 'left', 'right', 'action', 'use']) input.hush(a); return; } // אותה לחיצה שפתחה לא סוגרת
      if (open) {
        for (const a of ['up', 'down', 'left', 'right']) input.hush(a); // ההולך של הבית לא זז בזמן שמסתכלים
        const d = (input.pressed('left') || input.pressed('down') ? 1 : 0) - (input.pressed('right') || input.pressed('up') ? 1 : 0), L = around();
        if (d && L.length > 1) { const n = L[(L.indexOf(open) + d + L.length) % L.length]; if (n.c !== open.c) aside(n); pick(n); }
        else if (input.pressed('action') || input.pressed('use')) { input.consume('action'); input.consume('use'); close(); near = false; }
        else if (!call('home', 'inside')) close();
        return;
      }
      if (!spot) return; // ארונות: הבית עצמו מציע F (house8 · trophy)
      if (++t % 3) { if (near && input.pressed('action')) { const w = call('home', 'walker'); if (w) use(w); } return; }
      const w = call('home', 'walker'); if (!w || w.f !== spot.f || w.climbing) { if (near) { near = false; prompt(null); } return; }
      const dx = w.x - spot.x, dz = w.z - spot.z, out = dx * spot.nx + dz * spot.nz, u = dx * spot.nz - dz * spot.nx, face = -(Math.sin(w.yaw) * spot.nx - Math.cos(w.yaw) * spot.nz) > 0.9, other = acts.some((a) => !(face && a.act === 'sit') && Math.hypot(a.x - w.x, a.z - w.z) < 0.78), is = !other && out > 0 && out < REACH + (spot.high ? 0.7 : 0) && Math.abs(u) < spot.w / 2 + 0.3 && !call('ui', 'isOpen');
      if (is && (!near || t % 60 === 0)) { const n = won(0).length, of = slots.length; prompt({ keys: ['F'], text: n ? 'הגביעים שלך' : 'מדף הגביעים', sub: n ? `${n} מתוך ${of}` : 'עוד מחכה לגביע הראשון' }); }
      if (!is && near && !other) prompt(null);
      near = is; if (near && input.pressed('action')) use(w);
    },
    frame(dt) {
      if (!open || !big) return; ease = Math.min(1, ease + dt * 3.2); big.rotation.y += dt * 0.9;
      const k = 1 - (1 - ease) ** 3, q = open.k, a = from(open, 0.12 * q, 0.16 * q, open.front + (0.56 + (1 - k) * 0.35) * q); cam.x = a.x; cam.y = a.y; cam.z = a.z; const b = from(open, 0.12 * q, 0.105 * q, open.front); cam.lx = b.x; cam.ly = b.y; cam.lz = b.z; call('render', 'setCameraOverride', cam);
    },
  };
  function use(w) { const dx = w.x - spot.x, dz = w.z - spot.z; start(dx * spot.nz - dz * spot.nx); }
}
