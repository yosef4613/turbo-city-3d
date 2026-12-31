// משימה 9 מבחוץ (בפנים — ch2_mega.js) — גדעון: ההצעה, ואז, כשיוסף כבר הולך לרכב, "אה, ועוד דבר קטן" — ודגם של המגדלור בארון הזכוכית שלו.
//   { type: 'called_back', who, dist, lines } — הולכים אל הרכב; כשמתרחקים — הדמות קוראת אחריך, מתקרבת ומדברת.
//   HOOK של הנסיעה חזרה: רכב אפור יוצא אחריך ממגה־מוטורס, ונעלם אחרי חצי דרך (רמז למשימה 13).
import * as THREE from 'three';
import { box, cyl, mat, groundY, sceneGroup } from '../jobs/fx.js';
import { registerProps, makeProp, canvasTex, plane, text } from './props.js';
import { npcOf, player, D, headingOf, fwdX, fwdZ } from './ch1_kit.js';
import { roomsOf } from './ch1_rooms.js';
import { createDriver } from '../driver.js';
import { paintCar } from '../../city/street/car_picture.js';
import { runLengths, progressOn } from '../roadnet.js';

registerProps({
  // ארון זכוכית ובו דגם של המגדלור הכבוי, על האי
  lh_model: () => {
    const g = new THREE.Group(), wd = mat('#2b2420', { r: 0.5 }), wh = mat('#f4f1e6', { r: 0.6 }), rd = mat('#b3281e', { r: 0.5 }), rk = mat('#6b6a62', { r: 0.95 }), br = mat('#b98a35', { m: 0.8, r: 0.35 }), sea = mat('#1d4a63', { r: 0.25, m: 0.1 }), dk = mat('#15181c', { r: 0.4 });
    const st = box(0.62, 0.86, 0.62, wd); st.position.y = 0.43; g.add(st);
    const s = box(0.56, 0.03, 0.56, sea); s.position.y = 0.875; g.add(s);
    const r = cyl(0.2, 0.07, rk); r.position.y = 0.92; g.add(r); const r2 = cyl(0.13, 0.05, rk); r2.position.set(0.05, 0.97, 0.03); g.add(r2);
    for (let i = 0; i < 5; i++) { const c = cyl(0.075 - i * 0.007, 0.085, i === 4 ? rd : wh); c.position.y = 1.03 + i * 0.085; g.add(c); }
    const bal = cyl(0.07, 0.014, br); bal.position.y = 1.455; g.add(bal);
    const lamp = cyl(0.036, 0.07, dk); lamp.position.y = 1.5; g.add(lamp); const cap = cyl(0.045, 0.03, br); cap.position.y = 1.55; g.add(cap);
    for (const x of [-0.29, 0.29]) for (const z of [-0.29, 0.29]) { const p = box(0.014, 0.82, 0.014, br); p.position.set(x, 1.29, z); g.add(p); }
    const top = box(0.6, 0.02, 0.6, br); top.position.y = 1.7; g.add(top);
    return { group: g, size: [0.62, 1.72, 0.62], height: 1.72, focus: { y: 1.25, z: 0.3 }, dispose() {} };
  },
});

// ---------- חלון הראווה: האולם של גדעון, מאחורי הגב שלו ----------
// "תסתכל סביבך. שלושים מכונאים, מכוניות חדשות, שיש על הרצפה" — אולם שיש מואר, שורה של מכוניות ומכונאים בלבן.
const SW = 13, SH = 4.6;
// הרכבים: הדגמים האמיתיים של העיר, כמעט מהצד, עם השתקפות בשיש. [x, y (קו הגלגלים), גודל, צבע, כיוון, דגם]
const CARS = [[120, 232, 0.56, '#e2b53a', 1, 'midengine'], [330, 232, 0.56, '#2b6fb8', -1, 'gt'], [700, 232, 0.56, '#b9c0c6', 1, 'luxsuv'], [905, 232, 0.56, '#2f8f5b', -1, 'cabrio'],
  [210, 324, 0.98, '#c3241d', 1, 'sport'], [512, 324, 0.98, '#15171a', 1, 'luxury'], [816, 324, 0.98, '#f2f3f4', -1, 'muscle']];
const PIC = new Map();
function carPic([, , k, color, dir, type]) { // ~25 מ"ש לדגם — אחד בכל פעם (hallCars)
  const m = 66 * k, W = Math.ceil(m * 5.6), H = Math.ceil(m * 2.6), c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2;
  const q = c.getContext('2d'); q.scale(2, 2); q.translate(W / 2, H - m * 0.35); paintCar(q, type, color, (a, b, z) => [a * m, -b * m - z * m * 0.14, 0.14 * b - z], { yaw: dir * 1.27, eye: [0, 7, -40] }); return { c, W, H, up: H - m * 0.35, m };
}
function car(g, q) {
  const s = PIC.get(q); if (!s) return; const [x, y, k] = q, Y = y + 4 * k;
  g.save(); g.translate(x, Y); g.scale(1, -0.5); g.globalAlpha = 0.15; g.drawImage(s.c, -s.W / 2, -s.up - s.m * 0.2, s.W, s.H); g.restore(); g.drawImage(s.c, x - s.W / 2, Y - s.up, s.W, s.H);
}
// הרכבים נצבעים אחד־אחד, ואז התמונה מתעדכנת פעם אחת — בלי עצירה במשחק
function hallCars(tex) {
  let i = 0; const step = () => { if (!HALL) return PIC.clear(); if (i < CARS.length) { PIC.set(CARS[i], carPic(CARS[i])); i++; setTimeout(step, 50); return; } const c = tex.image; drawHall(c.getContext('2d'), c.width, c.height); tex.needsUpdate = true; PIC.clear(); };
  setTimeout(step, 50);
}
function man(g, x, y, k) { // מכונאי בסרבל לבן
  g.save(); g.translate(x, y); g.scale(k, k);
  g.fillStyle = 'rgba(0,0,0,.12)'; g.beginPath(); g.ellipse(0, 2, 20, 4, 0, 0, 7); g.fill();
  g.fillStyle = '#eef1f3'; g.fillRect(-11, -84, 22, 46); g.fillRect(-10, -40, 9, 40); g.fillRect(1, -40, 9, 40); g.fillRect(-18, -82, 7, 36); g.fillRect(11, -82, 7, 36);
  g.fillStyle = '#C8312B'; g.fillRect(-11, -62, 22, 4); g.fillStyle = '#c79672'; g.beginPath(); g.arc(0, -95, 10, 0, 7); g.fill(); g.fillStyle = '#1d1a18'; g.beginPath(); g.arc(0, -98, 10, Math.PI, 0); g.fill();
  g.restore();
}
function drawHall(g, w, h) {
    const Y = 176; // קו הקיר האחורי והרצפה
    let q = g.createLinearGradient(0, 0, 0, Y); q.addColorStop(0, '#cfd6dc'); q.addColorStop(1, '#f7f8f8'); g.fillStyle = q; g.fillRect(0, 0, w, Y);
    g.fillStyle = '#C8312B'; g.fillRect(0, 62, w, 46); g.fillStyle = '#fff'; g.fillRect(0, 112, w, 3); text(g, 'מגה־מוטורס', w / 2, 86, 34, '#ffffff', 900);
    for (let i = 0; i < 9; i++) { g.fillStyle = '#ffffff'; g.beginPath(); const x = 60 + i * 113, t = (x - w / 2) * 0.34; g.moveTo(x - 32 - t * 0.2, 6); g.lineTo(x + 32 - t * 0.2, 6); g.lineTo(x + 20 - t, 34); g.lineTo(x - 20 - t, 34); g.fill(); }
    q = g.createLinearGradient(0, Y, 0, h); q.addColorStop(0, '#e9e6df'); q.addColorStop(1, '#bfb9ad'); g.fillStyle = q; g.fillRect(0, Y, w, h - Y);
    g.strokeStyle = 'rgba(120,112,100,.35)'; g.lineWidth = 1.5; // אריחי שיש
    for (let i = -14; i <= 14; i++) { g.beginPath(); g.moveTo(w / 2 + i * 46, Y); g.lineTo(w / 2 + i * 150, h); g.stroke(); }
    for (const y of [Y + 14, Y + 36, Y + 70, Y + 122]) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = 'rgba(150,140,124,.4)'; for (let i = 0; i < 16; i++) { g.beginPath(); const x = (i * 197) % w, y = Y + 20 + ((i * 53) % 160); g.moveTo(x, y); g.bezierCurveTo(x + 40, y + 12, x + 70, y - 14, x + 130, y + 9); g.stroke(); }
    for (let i = 0; i < 15; i++) man(g, 34 + i * 69, Y + 18, 0.62 + (i % 3) * 0.02);
    for (const q of CARS) { if (q[2] > 0.9) { g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(q[0], h - 34, 168, 15, 0, 0, 7); g.fill(); } car(g, q); }
    for (const x of [20, 372, 664, 1000]) man(g, x, h - 36, 1.16);
    q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, 'rgba(255,255,255,.0)'); q.addColorStop(0.46, 'rgba(255,255,255,.0)'); q.addColorStop(0.5, 'rgba(255,255,255,.16)'); q.addColorStop(0.58, 'rgba(255,255,255,.03)'); g.fillStyle = q; g.fillRect(0, 0, w, h); // ברק הזגוגית
}
let HALL = null; // { root, x, z }
function hall(E, g) {
  if (HALL) return HALL;
  const near = (E.api('world').data().buildings || []).filter((b) => b.poi === 'mega_motors');
  let best = null;
  for (const b of near) for (let i = 0; i < b.poly.length; i++) {
    const a = b.poly[i], c = b.poly[(i + 1) % b.poly.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (L < SW + 1) continue;
    const ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L, t = Math.max(SW / 2 + 0.4, Math.min(L - SW / 2 - 0.4, (g.x - a[0]) * ux + (g.z - a[1]) * uz)), x = a[0] + ux * t, z = a[1] + uz * t, d = Math.hypot(g.x - x, g.z - z);
    if (!best || d < best.d) best = { x, z, d, nx: (g.x - x) / (d || 1), nz: (g.z - z) / (d || 1) };
  }
  if (!best || best.d > 14) return null;
  const root = sceneGroup(E, 'story-mega-hall'), h = headingOf(best.nx, best.nz);
  root.position.set(best.x, groundY(E, best.x + best.nx * 1.2, best.z + best.nz * 1.2), best.z); root.rotation.y = -h + Math.PI; // ‎+Z פונה אל הרחוב
  const add = (o, x, y, z) => { o.position.set(x, y, z); root.add(o); return o; };
  const fr = mat('#22262b', { m: 0.6, r: 0.35 }), red = mat('#C8312B', { r: 0.5 }), marble = mat('#ddd8cc', { r: 0.18, m: 0.05 });
  const pic = canvasTex(1024, 362, drawHall);
  add(plane(SW, SH, pic, { e: 0.62, r: 0.35 }), 0, SH / 2 + 0.12, 0.42);
  for (let i = 0; i <= 5; i++) add(box(0.09, SH, 0.16, fr), -SW / 2 + (i * SW) / 5, SH / 2 + 0.12, 0.5);
  add(box(SW + 0.3, 0.42, 0.9, red), 0, SH + 0.33, 0.45); add(box(SW + 0.3, 0.12, 0.6, fr), 0, 0.06, 0.35);
  add(box(SW, 0.03, 1.9, marble), 0, 0.02, 1.5);
  HALL = { root, x: best.x, z: best.z }; hallCars(pic);
  return HALL;
}
function hallOff() { if (HALL) { HALL.root.userData.dispose(); HALL = null; } }

let SET = null; // { g, p, at }
// הפנים של מגה־מוטורס זמינים (ch2_mega.js) — שום דבר מזה לא מוצב בחוץ
export function office(M, E) {
  if (!M.noRooms && roomsOf(E, 'mega')) { clear(); return; }
  const N = npcOf(E), poi = E.api('world').poi('mega_motors');
  if (!N || !poi) return;
  if (!N.get('gideon')) N.scene('gideon', { poi: 'mega_motors' });
  const g = N.get('gideon');
  if (g) hall(E, g);
  if (!g || SET) return;
  const h = g.heading, G = sceneGroup(E, 'story-gideon'), p = makeProp('lh_model', {});
  const x = g.x + Math.cos(h) * -1.5 - fwdX(h) * 0.5, z = g.z + Math.sin(h) * -1.5 - fwdZ(h) * 0.5;
  G.add(p.group); G.position.set(x, groundY(E, x, z), z); G.rotation.y = -h;
  SET = { G, p, at: { x, z, h } };
}
function clear() { hallOff(); if (SET) { SET.p.dispose(); SET.G.userData.dispose(); SET = null; } }

const called_back = {
  enter(M, s, st) { st.req = { foot: true }; st.t = 0; st.ph = st.phase = 'go'; },
  tick(M, s, st, E, dt) {
    st.t += dt;
    const N = npcOf(E), p = E.pos(), g = N && N.get(s.who);
    if (st.ph === 'go') {
      if (!g || (D(p, g) > (s.dist || 6) && st.t > 0.8) || st.t > 14) {
        st.ph = st.phase = 'call'; st.t = 0; M.dirty = true;
        const P = player(E); P.setControlEnabled(false);
        if (g) { const d = D(p, g), k = Math.max(0, d - 2.1) / Math.max(d, 0.1); st.to = { x: g.x + (p.x - g.x) * k, z: g.z + (p.z - g.z) * k }; N.walkTo(s.who, st.to.x, st.to.z); P.teleport(p.x, p.z, headingOf(g.x - p.x, g.z - p.z)); }
        E.say(M, { kind: 'scene', lines: s.lines }, () => { st.over = true; });
      }
      return null;
    }
    const cur = E.speaking();
    if (g && N) { const on = !!(cur && cur.char === s.who); if (on !== st.on) { st.on = on; N.talk(s.who, on); } N.lookAt(s.who, p.x, null, p.z); }
    // "אני אוסף היסטוריה של העיר. תחביב." — המצלמה עוברת לדגם שבארון
    const idx = cur ? s.lines.findIndex((l) => l.id === cur.id) : -1;
    if (idx !== st.ci && idx >= 0) {
      st.ci = idx;
      if (idx === 0 && SET) { const a = SET.at, y = groundY(E, a.x, a.z); st.cut = { a, y, t: 0 }; }
      else { st.cut = null; if (g) { const mx = (g.x + p.x) / 2, mz = (g.z + p.z) / 2, h = headingOf(p.x - g.x, p.z - g.z), y = groundY(E, mx, mz) + 1.5; player(E).cameraCut({ x: mx + Math.cos(h) * 3.1, y: y + 0.15, z: mz + Math.sin(h) * 3.1, lx: mx, ly: y - 0.1, lz: mz, fov: 40, duration: 20, then: 'hold' }); } }
    }
    if (st.cut) { const c = st.cut; c.t += dt; const u = Math.min(1, c.t / 6), r = 2.6 - 1.25 * u, h = c.a.h - 0.5 + 0.35 * u; if (c.t > 1.6) player(E).cameraCut({ x: c.a.x + fwdX(h) * r, y: c.y + 1.6, z: c.a.z + fwdZ(h) * r, lx: c.a.x, ly: c.y + 1.25, lz: c.a.z, fov: 34, duration: 9, then: 'hold' }); }
    return st.over ? 'done' : null;
  },
  target(M, s, st, E) { const v = st.ph === 'go' && M.lastCar && E.vehicle(M.lastCar); return v ? { x: v.x, z: v.z, radius: 4, label: 'הרכב שלך' } : null; },
  objective: (M, s, st) => (st.ph === 'go' ? s.objective : 'גדעון קורא אחריך'),
  exit(M, s, st, E) { const N = npcOf(E); if (N && N.get(s.who)) N.talk(s.who, false); player(E).cameraCut(null); player(E).setControlEnabled(true); },
};

export const HANDLERS = { called_back };
export const HOOKS = {
  'm09.s1': { enter(M, s, st, E) { office(M, E); } },
  'm09.s2': { enter(M, s, st, E) { office(M, E); } },
  'm09.s3': { enter(M, s, st, E) { office(M, E); } },
  'm09.s4': {
    enter(M, s, st, E) { st.gt = 0; },
    tick(M, s, st, E, dt) {
      const p = E.pos(), V = E.api('vehicles');
      if (!p.vid) return null;
      if (!st.grey) {
        if ((st.gt += dt) < 4) return null;
        const path = E.routePath([p, 'garage_turbo']);
        st.grey = { off: true };
        if (!path || path.length < 8) return null;
        const mm = E.api('world').poi('mega_motors'), q = E.shoulder(E.place({ x: mm.x + 14, z: mm.z + 6, approx: true }, 'road'), 0);
        const full = [[q.x, q.z], ...path], vid = E.spawnNpc(M, 'grey_sedan', q, { driver: 'ai' });
        if (vid) st.grey = { vid, drv: createDriver(full, { speed: 14 }), path: full, lens: runLengths(full), i: 1 };
        return null;
      }
      const g = st.grey, v = g.vid && E.vehicle(g.vid);
      if (!v || g.off) return null;
      const me = progressOn(g.path, g.lens, p.x, p.z, g.i, 60); g.i = me.i;
      const gap = me.s - g.drv.progress(), total = g.lens[g.lens.length - 1];
      const leave = me.s > total * 0.62; // חצי דרך — מאט, ונשאר מאחור
      const want = leave ? 0 : gap > 75 ? p.kmh / 3.6 + 5 : gap < 38 ? Math.max(0, p.kmh / 3.6 - 4) : p.kmh / 3.6;
      const out = g.drv.control(v, dt, want);
      V.setControls(g.vid, leave ? { brake: 0.5 } : out.controls);
      if (leave && gap > 160) { V.despawn(g.vid); g.off = true; clear(); }
      return null;
    },
    exit() { clear(); },
  },
};
