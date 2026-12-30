// מדף הגביעים בבית: רואים את הגביעים שהרווחת, ניגשים, ו-F מספר על כל אחד איך הרווחת אותו (חצים — הגביע הבא, E — חזרה).
// המקום — data/home/goal_shelf.json, לכל רמת פנים (tests/goals/shelf_spots.mjs מוצא ובודק). הבית עצמו לא משתנה. ציור אחד, בחומר של פנים הבית.
import * as THREE from 'three';
import { createInside, INSIDE, S } from '../home/inside.js';
import { K } from '../home/geom.js';
import { cup, empty } from './cups.js';

const STEP = 0.128, TIER_H = 0.3, Y0 = 0.86, DEPTH = 0.17, REACH = 1.45, WOOD = 0x6b4326, DARK = 0x432716;
export function createShelf({ ctx, call, cfg, cups, dayText }) {
  let mesh = null, big = null, spot = null, slots = [], open = null, near = false, told = '', acts = [], t = 0, ease = 0;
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
    hide(); const L = call('home', 'levels'), w = call('home', 'walker'), P = L && cfg.levels[L.int]; if (!P || !w || !w.floorY) return false;
    spot = { ...P, y: w.floorY[P.f] || 0 }; const all = cups(), cols = Math.max(3, Math.floor((spot.w - 0.05) / STEP)), rows = Math.min(4, Math.max(3, Math.ceil(all.length / cols))), room = cols * rows;
    // לכל גביע מקום קבוע. קיר צר: קודם מה שהרווחת, ואז הזהב
    const L2 = all.length <= room ? all : all.slice().sort((a, b) => b.on - a.on || b.tier - a.tier).slice(0, room), wide = (cols - 1) * STEP; slots = [];
    const B = createInside(24000); board(B, spot.w, cols, rows);
    L2.forEach((g, i) => { const c = i % cols, r = rows - 1 - Math.floor(i / cols), x = -wide / 2 + (cols - 1 - c) * STEP, y = Y0 + r * TIER_H + 0.012; slots.push({ g, x, y, r }); B.at(x, y, DEPTH * 0.52); if (g.on) cup(B, g.tier, g.top); else empty(B); B.pop(); });
    mesh = new THREE.Mesh(B.build(), INSIDE().mat); mesh.name = 'goal-shelf'; mesh.userData.shadow = false; mesh.position.set(spot.x, spot.y, spot.z); mesh.rotation.y = Math.atan2(spot.nx, spot.nz); mesh.updateMatrixWorld(true);
    call('render', 'add', mesh); acts = ((call('home', 'interior') || {}).actions || []).filter((a) => a.f === spot.f); return true;
  }
  function hide() { close(); if (near) { near = false; prompt(null); } if (mesh) { call('render', 'remove', mesh); mesh.geometry.dispose(); mesh = null; } spot = null; slots = []; }
  const prompt = (o) => { call('ui', 'prompt', o); told = o ? o.text : ''; };
  const at = (x, y, z) => v.set(x, y, z).applyMatrix4(mesh.matrixWorld);
  const won = () => slots.filter((s) => s.g.on);
  // הסדר של החצים: שורה אחרי שורה, מימין לשמאל
  function pick(s) {
    open = s; ease = 0; if (big) { call('render', 'remove', big); big.geometry.dispose(); big = null; }
    const B = createInside(4000); cup(B, s.g.tier, s.g.top); big = new THREE.Mesh(B.build(), INSIDE().mat); big.name = 'goal-shelf'; big.userData.shadow = false; const p = at(s.x, s.y + 0.02, DEPTH + 0.1); big.position.copy(p); big.rotation.y = mesh.rotation.y; call('render', 'add', big);
    const L = won(), i = L.indexOf(s); call('ui', 'goalSheet', { art: s.g.art, tier: s.g.tier, t: s.g.name, s: s.g.desc, day: dayText(s.g.day), n: i + 1, of: L.length });
  }
  function close() { if (!open) return; open = null; if (big) { call('render', 'remove', big); big.geometry.dispose(); big = null; } call('ui', 'goalSheet', null); told = ''; }
  function start(u) {
    const L = won(); if (!L.length) { call('ui', 'toast', 'המדף מחכה. הגביע הראשון — בטלפון, ב"הישגים"', { kind: 'info', icon: 'medal', ms: 4200 }); return; }
    // יוסף צעד אחורה, כדי שהמצלמה תעמוד בינו לבין המדף
    const w = call('home', 'walker'), q = at(Math.max(-0.5, Math.min(0.5, u)), 0, 1.15); if (w && w.free(q.x, q.z, spot.f)) call('home', 'walkTo', q.x, q.z, Math.atan2(-spot.nx, spot.nz), spot.f);
    prompt(null); call('audio', 'play', 'pickup', { volume: 0.5 });
    pick(L.slice().sort((a, b) => Math.abs(a.x - u) + Math.abs(a.r - 2) * 0.12 - Math.abs(b.x - u) - Math.abs(b.r - 2) * 0.12)[0]);
  }
  return {
    show, hide, get on() { return !!mesh; }, get open() { return open ? open.g.id : null; }, get slots() { return slots.map((s) => ({ id: s.g.id, on: s.g.on })); }, spot: () => (spot ? { ...spot } : null),
    step(input) {
      if (!mesh) return;
      if (open) {
        for (const a of ['up', 'down', 'left', 'right']) input.hush(a); // ההולך של הבית לא זז בזמן שמסתכלים
        const d = (input.pressed('left') || input.pressed('down') ? 1 : 0) - (input.pressed('right') || input.pressed('up') ? 1 : 0), L = won();
        if (d && L.length > 1) pick(L[(L.indexOf(open) + d + L.length) % L.length]);
        else if (input.pressed('action') || input.pressed('use')) { input.consume('action'); input.consume('use'); close(); near = false; }
        else if (!call('home', 'inside')) close();
        return;
      }
      if (++t % 3) { if (near && input.pressed('action')) { const w = call('home', 'walker'); if (w) use(w); } return; }
      const w = call('home', 'walker'); if (!w || w.f !== spot.f || w.climbing) { if (near) { near = false; prompt(null); } return; }
      const dx = w.x - spot.x, dz = w.z - spot.z, out = dx * spot.nx + dz * spot.nz, u = dx * spot.nz - dz * spot.nx, other = acts.some((a) => Math.hypot(a.x - w.x, a.z - w.z) < 0.78), is = !other && out > 0 && out < REACH && Math.abs(u) < spot.w / 2 + 0.3 && !call('ui', 'isOpen');
      if (is && (!near || t % 60 === 0)) { const n = won().length, of = slots.length; prompt({ keys: ['F'], text: n ? 'הגביעים שלך' : 'מדף הגביעים', sub: n ? `${n} מתוך ${of}` : 'עוד מחכה לגביע הראשון' }); }
      if (!is && near && !other) prompt(null);
      near = is; if (near && input.pressed('action')) use(w);
    },
    frame(dt) {
      if (!open || !mesh) return; ease = Math.min(1, ease + dt * 3.2); big.rotation.y += dt * 0.9;
      const k = 1 - (1 - ease) ** 3, a = at(open.x + 0.12, open.y + 0.16, DEPTH + 0.56 + (1 - k) * 0.35); cam.x = a.x; cam.y = a.y; cam.z = a.z; const b = at(open.x + 0.12, open.y + 0.105, DEPTH); cam.lx = b.x; cam.ly = b.y; cam.lz = b.z; call('render', 'setCameraOverride', cam);
    },
  };
  function use(w) { const dx = w.x - spot.x, dz = w.z - spot.z; start(dx * spot.nz - dz * spot.nx); }
}
