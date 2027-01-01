// הרכבים בחצר (r9-myhome): לוח המפתחות ליד החניות — בוחרים רכב, יושבים ויוצאים; וצינור לרחיצה: מים, קצף, שטיפה, והרכב מבריק באמת.
// הרכבים עצמם, הצבע והשדרוגים — של economy ו-vehicles (house8 · syncCars מחנה אותם). כאן רק הבחירה והרחיצה.
import * as THREE from 'three';
import { createBuilder, K } from '../geom.js';

const SEE = 30, DIRTY = 0.22, hash = (a) => { const s = Math.sin(a * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }, head = (dx, dz) => Math.atan2(dx, -dz), ph3 = ['להרטיב', 'להקציף', 'לשטוף'];

export function createYardCars({ ctx, call, say, hint, sfx, open }) {
  let L = null, near = false, box = null, at = null, key = '', chk = 0, act = false, busy = null, list = [], T = 0, back = null; // back — רכב שנרחץ ועומד בחצר: חוזר לחניה כשהולכים
  const kill = (m) => { if (m) { m.removeFromParent(); m.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); } };
  function mesh(fn, name) { const B = createBuilder(); fn(B); const m = new THREE.Mesh(B.build(), L.mat); m.name = name; m.castShadow = false; m.receiveShadow = true; m.userData.shadow = false; m.userData.tcShadowSet = true; return m; }
  const cars = () => (call('economy', 'ownedVehicles') || []).filter((v) => !v.boat), get = (vid) => (vid ? call('vehicles', 'get', vid) : null), here = (v) => v && L.stalls.some((s) => Math.hypot(v.x - s.x, v.z - s.z) < 3);
  // מקום ללוח: ליד החניה הראשונה, מחוץ לכל החניות ולדרך
  function spot() { const s0 = L.stalls[0]; if (!s0) return null; const bad = (x, z) => !L.free(x, z) || L.stalls.some((s) => Math.abs(x - s.x) < 1.65 && Math.abs(z - s.z) < 3.1), C = []; for (let r = 2; r < 8; r += 0.5) for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, x = s0.x + Math.cos(a) * r, z = s0.z + Math.sin(a) * r; if (!bad(x, z) && !bad(x + 0.5, z) && !bad(x - 0.5, z)) C.push([r + Math.hypot(x - L.door.x, z - L.door.z) * 0.12, x, z]); } C.sort((a, b) => a[0] - b[0]); return C[0] ? [C[0][1], C[0][2]] : null; }
  function draw() {
    kill(box); box = null; if (!near || !L) return; at = at || spot(); if (!at) return; const o = L.toW(0, 0);
    box = mesh((B) => { // עמדת עץ עם גג קטן: ווים ומפתחות, ומתחת גליל הצינור הירוק ודלי
      for (const s of [-1, 1]) B.box(0.09, 1.75, 0.09, s * 0.5, 0.875, 0, 0x6f4a2a, K.wood); B.box(0.92, 0.62, 0.05, 0, 1.28, 0, 0x9a6d40, K.wood); B.box(0.84, 0.54, 0.012, 0, 1.28, 0.03, 0x3f2f22, K.wood); for (const s of [-1, 1]) { B.box(0.66, 0.035, 0.42, s * 0.29, 1.82, 0, 0xa8432e, K.lacquer); } B.box(1.22, 0.05, 0.12, 0, 1.85, 0, 0x8a3422, K.lacquer);
      for (let i = 0; i < 8; i++) { const x = -0.33 + (i % 4) * 0.22, y = i < 4 ? 1.44 : 1.22; B.box(0.012, 0.012, 0.05, x, y, 0.055, 0xd8b050, K.metal); if (i < Math.max(1, Math.min(8, cars().length))) { const c = [0xc8342a, 0x2f6fae, 0xe0a030, 0x3f8f5a, 0x7a4fa0, 0xf0ede4, 0x24282c, 0xd8602a][i]; B.box(0.014, 0.075, 0.006, x + 0.004, y - 0.05, 0.075, 0xcfd4d8, K.metal); B.box(0.05, 0.065, 0.012, x - 0.008, y - 0.115, 0.075, c, K.lacquer); } }
      for (let r = 0; r < 4; r++) for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283, b = ((i + 1) / 18) * 6.283, R = 0.215 - (r % 2) * 0.03, z = 0.07 + r * 0.032; B.rod([Math.cos(a) * R, 0.68 + Math.sin(a) * R, z], [Math.cos(b) * R, 0.68 + Math.sin(b) * R, z], 0.017, r % 2 ? 0x3aa05a : 0x2f8a4c, K.lacquer, 6); } B.rod([0, 0.68, 0], [0, 0.68, 0.2], 0.05, 0x2a2e32, K.metal, 10, true); B.rod([0.2, 0.62, 0.17], [0.3, 0.38, 0.2], 0.017, 0x2f8a4c, K.lacquer, 6); B.rod([0.3, 0.38, 0.2], [0.31, 0.26, 0.22], 0.024, 0xd8a030, K.metal, 8, true);
      B.cyl(0.13, 0.24, -0.72, 0.12, 0.12, 0x2f6fae, K.lacquer, 14, true, 0.155); B.cyl(0.135, 0.02, -0.72, 0.235, 0.12, 0xe8f4f8, K.plain, 14); B.box(0.13, 0.05, 0.09, -0.68, 0.265, 0.12, 0xf0c040, K.leaf, 0.4);
    }, 'home-keys'); const s0 = L.stalls[0]; box.position.set(at[0] - o.x, L.ground(at[0] - o.x, at[1] - o.z), at[1] - o.z); { const ax = s0.x - Math.sin(s0.heading) * 6, az = s0.z + Math.cos(s0.heading) * 6; box.rotation.y = Math.atan2(ax - at[0], az - at[1]); } /* פונה אל השביל שלפני החניות */ L.group.add(box);
  }

  // ---------- לבחור רכב ----------
  function keys() {
    const C = cars(), H = call('city', 'homes'); if (!C.length) { say('עוד אין לך רכב משלך. קונים בסוכנות הרכב, או מקבלים בסיפור', 'car', 3400); return; }
    const cards = C.map((c) => { const v = get(c.vid), T0 = call('economy', 'takeInfo', c.id) || {}, away = H && H.holds && H.holds(c.id), home = here(v), d = v ? call('vehicles', 'dirt', c.vid) || 0 : 0; return { item: { name: c.name, note: away ? 'חונה בבית אחר שלך' : home ? (d > 0.6 ? 'בחניה. צריך רחיצה' : 'בחניה של הבית') : v ? 'בעיר. יביאו אותו לשער' : 'במוסך. יביאו אותו לשער', verb: 'לשבת ולצאת', art: { car: { type: c.type, color: c.color, ...(c.custom ? { custom: c.custom } : null) } }, no: T0.broken ? 'הרכב לא נוסע. מתקנים אותו במוסך של טורבו' : away ? 'הוא חונה בבית אחר שלך. לוקחים אותו משם' : '' }, out: 1, run: T0.broken || away ? null : () => take(c, home) }; });
    open('באיזה רכב יוצאים?', cards, 'full'); sfx('pick', 0.4);
  }
  function take(c, home) {
    const vid = call('economy', 'takeVehicle', c.id); if (!vid) { say('אי אפשר להוציא אותו כרגע', 'car', 2200); return false; }
    if (!home) { const g = L.exit; call('vehicles', 'teleport', vid, { x: g.x, z: g.z, heading: g.h }); }
    if (call('player', 'vehicle')) call('player', 'exit'); call('player', 'enter', vid); sfx('doorOpen', 0.5); say(`${c.name}. נסיעה טובה`, 'car', 2400); ctx.emit('home:car', { id: c.id, vid }); return true;
  }

  // ---------- רחיצה ----------
  const size = (c) => { const q = call('vehicles', 'spec', c.type) || {}; return { len: q.len || 4.3, w: q.w || 1.8, h: q.h || 1.45 }; };
  function dirtyCar(p) { let b = null, bd = 4.2; for (const c of list) { const v = get(c.vid); if (!here(v)) continue; const d = Math.hypot(v.x - p.x, v.z - p.z); if (d < bd && (call('vehicles', 'dirt', c.vid) || 0) > DIRTY && size(c).len > 2.4) { bd = d; b = { ...c, v }; } } return b; }
  // כתם קצף: כיפה שטוחה על הפח (N — הכיוון שלו), לבנה בלי צל חד, ולידה שתיים קטנות
  function blob(B, x, y, z, N, r, i) {
    const u = new THREE.Vector3(Math.abs(N.y) > 0.9 ? 1 : 0, Math.abs(N.y) > 0.9 ? 0 : 1, 0).cross(N).normalize(), v = N.clone().cross(u), at = (a, b, c) => [x + u.x * a + v.x * b + N.x * c, y + u.y * a + v.y * b + N.y * c, z + u.z * a + v.z * b + N.z * c], R = [[1.04, -0.35], [1, 0.05], [0.84, 0.26], [0.52, 0.41], [0, 0.48]], up = [N.x * 0.35, N.y * 0.35 + 0.65, N.z * 0.35];
    for (const [ox, oy, k] of [[0, 0, 1], [0.9 * Math.cos(i), 0.9 * Math.sin(i), 0.62], [0.85 * Math.cos(i + 2.4), 0.85 * Math.sin(i + 2.4), 0.5]]) { const q = r * k; for (let s = 0; s < 8; s++) { const a = s * 0.7854, b = a + 0.7854; for (let j = 0; j < 4; j++) { const [r0, h0] = R[j], [r1, h1] = R[j + 1], P = (e, w, h) => at(ox * r + Math.cos(e) * w * q, oy * r + Math.sin(e) * w * q, h * q); B.quad(P(a, r0, h0), P(b, r0, h0), P(b, r1, h1), P(a, r1, h1), up, [0xdfeaf0, 0xeef5f9, 0xf8fcfe, 0xffffff][j], K.leaf); } } }
  }
  // הקצף על הרכב עצמו: קרניים אל הגוף מלמעלה ומהצדדים, כתם בכל פגיעה
  function foam({ len, w, h }, vid) {
    const P = [], obj = call('vehicles', 'object3d', vid), n = Math.round(len * 120); if (obj) { obj.updateMatrixWorld(true); const ray = new THREE.Raycaster(), a = new THREE.Vector3(), b = new THREE.Vector3(), inv = obj.matrixWorld.clone().invert(); for (let i = 0; i < n; i++) { const z = (hash(i) - 0.5) * (len - 0.2), sd = i % 2 ? (i % 4 === 1 ? 1 : -1) : 0; if (sd) { a.set(sd * (w / 2 + 1), h * (0.3 + 0.5 * hash(i + 5)), z); b.set(0, a.y, z); } else { a.set((hash(i + 7) - 0.5) * w * 0.94, h + 1, z); b.set(a.x, 0, z); } a.applyMatrix4(obj.matrixWorld); b.applyMatrix4(obj.matrixWorld); ray.set(a, b.clone().sub(a).normalize()); ray.far = a.distanceTo(b); const q = ray.intersectObject(obj, true).find((e) => e.object.isMesh && e.object.visible); if (!q) continue; const l = q.point.clone().applyMatrix4(inv); if (sd ? Math.abs(l.x) < w * 0.37 : l.y < h * 0.48) continue; const N = q.face ? q.face.normal.clone().transformDirection(q.object.matrixWorld).transformDirection(inv) : new THREE.Vector3(sd, sd ? 0 : 1, 0); if (N.dot(new THREE.Vector3(sd, sd ? 0 : 1, 0)) < 0) N.negate(); { const o = sd ? 0.03 : 0.006; P.push([l.x + N.x * o, l.y + N.y * o, l.z + N.z * o, sd, N]); } } }
    if (P.length < 12) for (let i = 0; i < n; i++) P.push([(hash(i) - 0.5) * w * 0.7, h * 0.98, (hash(i + 3) - 0.5) * len * 0.4, 0, new THREE.Vector3(0, 1, 0)]);
    return mesh((B) => { P.forEach(([x, y, z, sd, N], i) => { blob(B, x, y, z, N, 0.045 + 0.05 * hash(i + 9), i); }); }, 'home-foam');
  }
  const jetMesh = () => mesh((B) => { for (let i = 0; i < 90; i++) { const u = hash(i), s = 0.012 + 0.026 * u; B.box(s, s, 0.05 + 0.06 * hash(i + 2), (hash(i + 4) - 0.5) * 0.42 * u, (hash(i + 8) - 0.5) * 0.42 * u + Math.sin(u * 3.14) * 0.1, -u, i % 3 ? 0xd4f0fb : 0xffffff, K.lamp); } }, 'home-jet');
  const shine = (D) => mesh((B) => { for (let i = 0; i < 9; i++) { const a = i * 2.4, x = Math.cos(a) * D.w * 0.46, z = Math.sin(a) * D.len * 0.42, y = D.h * (0.72 + 0.3 * hash(i)); for (const [w, h] of [[0.012, 0.2], [0.2, 0.012]]) B.box(w, h, 0.012, x, y, z, 0xffffff, K.lamp); } }, 'home-shine');
  // מקום פתוח בחצר: על השביל או ברחבה, עם מקום לעמוד ועם קו ראייה פנוי למצלמה
  function place(c, D) {
    const zc = (L.drive.z0 + L.drive.z1) / 2, clear = (a, b) => [0, 0.25, 0.5, 0.75, 1].every((k) => L.free(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)), others = list.map((e) => (e.vid === c.vid ? null : get(e.vid))).filter(Boolean);
    for (const lx of [(L.court.x0 + L.court.x1) / 2, L.drive.x0 + 11, L.drive.x0 + 14, L.drive.x0 + 8]) for (const h of [-Math.PI / 2, 0]) { const q = L.toW(lx, zc), f = [Math.sin(h), -Math.cos(h)], r = [Math.cos(h), Math.sin(h)], at2 = (a, b) => [q.x + r[0] * a - f[0] * b, q.z + r[1] * a - f[1] * b]; if (others.some((w) => Math.hypot(w.x - q.x, w.z - q.z) < 5) || ![[1, 1], [1, -1], [-1, 1], [-1, -1]].every(([a, b]) => L.free(...at2((a * D.w) / 2, (b * D.len) / 2)))) continue;
      for (const s of [1, -1]) { const man = at2(s * (D.w / 2 + 1.35), -D.len * 0.12); if (!L.free(man[0], man[1])) continue; for (const [a, b] of [[3.7, 4.3], [4.4, 3.4], [3.2, 5], [4.6, -4.2]]) { const cam = at2(s * a, b); if (clear(cam, [q.x, q.z]) && clear(cam, man)) return { x: q.x, z: q.z, h, man, cam }; } } }
    return null;
  }
  function wash(c) {
    const D = size(c), W = place(c, D); if (!W) { say('אין כרגע מקום פנוי בחצר לרחיצה', 'car', 2400); return false; } const v = { x: W.x, z: W.z, heading: W.h }, o = L.toW(0, 0), e0 = { p: W.man }; back = null;
    call('vehicles', 'teleport', c.vid, { x: W.x, z: W.z, heading: W.h }); call('player', 'teleport', W.man[0], W.man[1], head(W.x - W.man[0], W.z - W.man[1])); const P = call('player', 'position');
    const gy = L.ground(v.x - o.x, v.z - o.z), top = gy, F = foam(D, c.vid), J = [0, 1, 2].map(() => jetMesh()), Sh = shine(D), h = head(v.x - e0.p[0], v.z - e0.p[1]); F.visible = Sh.visible = false; for (const m of [F, ...J, Sh]) L.group.add(m); for (const m of [F, Sh]) { m.position.set(v.x - o.x, top, v.z - o.z); m.rotation.y = -v.heading; }
    const nz = mesh((B) => { B.rod([0, 0, 0.12], [0, 0, -0.16], 0.022, 0x2f8a4c, K.lacquer, 8, true); B.rod([0, 0, -0.16], [0, 0, -0.26], 0.03, 0xd8a030, K.metal, 8, true); B.box(0.03, 0.1, 0.04, 0, -0.06, -0.02, 0x2a2e32, K.metal); }, 'home-nozzle'), G = new THREE.Group(); G.add(nz); call('player', 'setAction', 'give', { prop: G, dy: 0.02, dz: 0.05 });
    const Y = L.Y0 + gy; call('player', 'cameraCut', { x: W.cam[0], y: Y + 1.95, z: W.cam[1], lx: v.x, ly: Y + D.h * 0.45, lz: v.z, fov: 46, duration: 60, then: 'back' });
    const d0 = Math.min(1, call('vehicles', 'dirt', c.vid) || 1); let k = 0, t = 0, sp = 0;
    busy = { c, step(dt, input) {
      t += dt; call('player', 'guide', { x: W.man[0], z: W.man[1], heading: h }); if ((sp -= dt) <= 0 && k !== 1 && k < 3) { sp = 0.42; sfx('splashSmall', 0.2); } if (k === 3) return t > 1.5; if (input.pressed('use') && t > 0.3) return true;
      if (key !== 'w' + k) { key = 'w' + k; hint({ keys: ['F'], text: ph3[k], sub: `${k + 1} מתוך 3 · E — מספיק` }); } if (k === 0) call('vehicles', 'soil', c.vid, d0 * (1 - 0.35 * Math.min(1, t / 2.4))); if (k === 2) call('vehicles', 'soil', c.vid, d0 * 0.65 * (1 - Math.min(1, t / 2.2)));
      if (t > 2.6 || (t > 0.7 && input.pressed('action'))) { k++; t = 0; sfx(k === 3 ? 'chime' : 'click', 0.4); if (k === 3) { hint(null); key = ''; call('vehicles', 'wash', c.vid); say(`${c.name} מבריק`, 'car', 2600); ctx.emit('home:washed', { id: c.id, vid: c.vid }); } } return false;
    }, frame(dt) {
      const on = k === 0 || k === 2, p = call('player', 'position') || P, x = p.x - o.x + Math.sin(h) * 0.62, z = p.z - o.z - Math.cos(h) * 0.62, y = p.y - L.Y0 + 1.12, dist = Math.max(1.2, Math.hypot(v.x - p.x, v.z - p.z) - D.w * 0.45), sw = Math.sin(T * 1.7) * 0.32; J.forEach((m, i) => { const q = (T * 2.6 + i / 3) % 1; m.visible = on; m.position.set(x + Math.sin(h + sw) * q * dist * 0.4, y, z - Math.cos(h + sw) * q * dist * 0.4); m.rotation.set(-0.05, -(h + sw), 0, 'YXZ'); m.scale.set(1 + q, 1 + q, dist); });
      F.visible = k === 1 || (k === 2 && t < 2.3); const g = k === 1 ? Math.min(1, t / 1.6) : 1 - Math.min(1, t / 2.2); F.geometry.setDrawRange(0, k === 1 ? Math.floor((F.geometry.attributes.position.count / 3) * Math.min(1, t / 1.7)) * 3 : Infinity); F.scale.x = 1.055; F.scale.y = k === 1 ? 1 : Math.max(0.01, 0.4 + 0.6 * g); F.position.y = k === 1 ? top : top - (1 - g) * 0.7; Sh.visible = k === 3; if (k === 3) { const s = Math.abs(Math.sin(t * 5)); Sh.scale.set(1, 0.9 + 0.1 * s, 1); Sh.position.y = top + 0.03 * s; Sh.visible = s > 0.25; }
    }, end() { for (const m of [F, ...J, Sh]) kill(m); nz.geometry.dispose(); call('player', 'setAction', null); call('player', 'cameraCut', null); call('player', 'guide', null); hint(null); key = ''; if (k < 3) call('vehicles', 'soil', c.vid, k === 0 ? d0 : d0 * 0.65); back = c; } };
    return true;
  }
  function stop() { if (busy) { const b = busy; busy = null; b.end(); } }

  return {
    attach(o) { stop(); kill(box); box = null; at = null; near = false; L = { ...o, stalls: o.stalls.map((s) => { const w = o.toW(s.x, s.z); return { x: w.x, z: w.z, heading: s.heading }; }) }; const D = o.drive, a = o.toW(D.x0 + 3.5, (D.z0 + D.z1) / 2); L.exit = { x: a.x, z: a.z, h: -Math.PI / 2 }; },
    tick(dt, inside) { if (!L) return; T += dt; if ((chk -= dt) > 0) return; chk = 0.6; act = !!call('missions', 'active'); const P = call('player', 'position'), s = L.stalls[0]; if (!P || !s) return; const n = !inside && Math.hypot(P.x - s.x, P.z - s.z) < SEE; if (n !== near) { near = n; draw(); } if (n) list = cars().filter((c) => c.vid); if (busy && (act || inside)) stop(); if (back && !busy) { const v = get(back.vid); if (!v || call('player', 'vehicle') === back.vid || here(v)) back = null; else if (inside || Math.hypot(P.x - v.x, P.z - v.z) > 26) { const i = L.stalls.findIndex((q) => !cars().some((c) => { const w = get(c.vid); return w && Math.hypot(w.x - q.x, w.z - q.z) < 2.6; })); if (i >= 0) call('vehicles', 'teleport', back.vid, L.stalls[i]); back = null; } } },
    get busy() { return !!busy; },
    /** בחוץ. true — ההנחיה שלנו על המסך, או רוחצים */
    step(p, foot, input, dt) {
      if (busy) { if (busy.step(dt, input)) stop(); return true; } const set = (k, o) => { if (k !== key) { key = k; hint(o); } }; if (!L || !near || !foot || act || call('player', 'controlEnabled') === false) { if (key) set('', null); return false; }
      if (at && Math.hypot(p.x - at[0], p.z - at[1]) < 1.6) { const n = cars().length; set('keys' + n, { keys: ['F'], text: 'לוח המפתחות', sub: n ? `${n === 1 ? 'רכב אחד' : n + ' רכבים'} שלך` : 'מחכה לרכב הראשון' }); if (input.pressed('action')) { set('', null); keys(); } return true; }
      const c = dirtyCar(p); if (c) { set('wash' + c.id, { keys: ['F'], text: 'לרחוץ את הרכב', sub: c.name }); if (input.pressed('action')) { set('', null); wash(c); } return true; } if (key) set('', null); return false;
    },
    frame(dt) { if (busy) busy.frame(dt); }, keys, take, wash, redraw: draw, info: () => ({ at: at && at.slice(), near, busy: busy ? busy.c.id : null, cars: cars().map((c) => [c.id, c.vid, here(get(c.vid)), c.vid ? call('vehicles', 'dirt', c.vid) : null]) }),
    dispose() { stop(); kill(box); box = null; },
  };
}
